"""Build the offline MERP-ui lore preview from release inputs, from the project root."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / 'module.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+', VERSION):
    raise ValueError('The preview requires a numeric module version')
OUT = ROOT / 'dist' / f'MERP-UI-{VERSION}-Bestiaire-Lore.html'
OUT.parent.mkdir(exist_ok=True)

PAGE = r"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>MERP-ui __VERSION__ · Bestiaire</title>
<style>
:root{
 --pine:#163e33;--forest:#10362c;--moss:#355747;--ink:#232f29;--faint:#5b635a;
 --line:#d6cdb9;--paper:#fffdf6;--brass:#99612d;--gold:#e1be80;--rust:#87462a;
 --serif:Georgia,"Times New Roman",serif;--sans:"Segoe UI",system-ui,sans-serif
}
*{box-sizing:border-box}
html{min-height:100%;background:#f4eee0}
body{margin:0;color:var(--ink);font:15px/1.5 var(--sans);
 background:radial-gradient(ellipse at 45% 0%,#fffdf6ac,transparent 78%),repeating-linear-gradient(80deg,#6c482505 0 1px,transparent 1px 4px);min-height:100vh}
button,select,input{font:inherit;color:inherit}
button,select,label[for=error],input[type=checkbox]{cursor:pointer}
button,select,input:not([type=checkbox]){border:1px solid var(--line);border-radius:7px;background:var(--paper)}
button{display:inline-flex;gap:.48em;align-items:center;justify-content:center;line-height:1.3;min-height:38px;padding:8px 12px;transition:background .15s,border-color .15s}
button:hover,select:hover{background:#eee9d8;border-color:#998963}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #bc862b;outline-offset:3px}
[hidden]{display:none!important}
svg{display:block}
.ico{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.wrap{width:min(1120px,calc(100% - 64px));margin:auto}
header{position:relative;background:linear-gradient(116deg,#102e28 8%,#174537 47%,#345845);color:#fff9e9;isolation:isolate;overflow:hidden;border-bottom:3px solid #bd9458}
#woods{z-index:-1;position:absolute;bottom:0;right:0;height:100%;width:min(68vw,980px);pointer-events:none}
header .wrap{display:flex;align-items:center;gap:23px;min-height:156px;padding-block:26px}
#seal{height:89px;width:74px;flex:none;color:var(--gold)}
h1,h2,h3,p{margin:0}
h1,h2,h3{font-family:var(--serif);font-weight:normal;text-wrap:balance}
h1{font-size:clamp(34px,4.5vw,51px);line-height:1.06;letter-spacing:-.03em;margin:.13em 0 .18em}
#intro{font-size:14px;color:#e3e9dd}
.kicker{font-size:11px;letter-spacing:.145em;font-weight:700;text-transform:uppercase;color:var(--brass)}
header .kicker{color:var(--gold)}
.lang{margin-left:auto;display:flex;gap:0;align-self:flex-start;background:#132f28c9;border:1px solid #c7ceae85;border-radius:7px;overflow:hidden}
.lang button{min-height:32px;padding:5px 11px;font-size:12px;border:0;border-radius:0;color:#fffdf5;font-weight:650;background:transparent}
.lang button:hover{background:#ffffff2b}
.lang button[aria-pressed=true]{color:#123729;background:#f8ebcb}
.lang button:focus-visible{outline-offset:-3px}
#sceneBar{padding:20px 0;display:flex;gap:14px;align-items:center}
#sceneBar>.kicker{flex:none}
#presets{display:flex;gap:8px;flex-wrap:wrap}
#presets button{font-weight:550;font-size:13.5px;min-height:39px;background:#fffbf0a8;border-color:#ccc2ae}
#presets button:hover{background:#e9e6d1}
#presets button[aria-pressed=true]{background:var(--pine);border-color:var(--pine);color:#fffdf3}
#presets button[aria-pressed=true] svg{color:var(--gold)}
.grid{display:grid;grid-template-columns:minmax(370px,.93fr) minmax(0,1.26fr);gap:22px;align-items:start;padding-bottom:24px}
.panel{background:var(--paper);border:1px solid var(--line);border-radius:13px;box-shadow:0 4px 14px #452c1208}
#controls{padding:22px 24px}
h2{font-size:27px;line-height:1.24;color:var(--pine)}
#controls h2,.messageHead{display:flex;align-items:center;gap:11px}
#controls h2 .ico,.messageHead .ico{height:23px;width:23px;color:var(--brass)}
.row{display:grid;gap:16px;grid-template-columns:1fr 1fr;margin-top:17px}
.row.skill{grid-template-columns:minmax(0,1fr) 127px}
.field{margin-top:17px}
.label,label{font-size:13px;font-weight:650;display:block;color:var(--moss);margin-bottom:6px}
select,input:not([type=checkbox]){min-height:42px;min-width:0;width:100%;font-size:14px;padding:7px 11px}
select{appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--moss) 50%),linear-gradient(135deg,var(--moss) 50%,transparent 50%);background-position:calc(100% - 17px) 51%,calc(100% - 12px) 51%;background-size:5px 5px;background-repeat:no-repeat;padding-right:29px;text-overflow:ellipsis}
select:hover{background-color:#fbf7eb}
.stepper{display:flex;align-items:stretch;border:1px solid var(--line);border-radius:7px;overflow:hidden}
.stepper button{min-height:40px;border:0;border-radius:0;padding:0;width:34px;flex:none;font-size:19px;color:var(--pine);background:#f4f1e7}
.stepper button:hover{background:#e9e4d3}
.stepper input[type=number]{padding:0;width:100%;min-height:40px;border:0;appearance:textfield;-moz-appearance:textfield;text-align:center;border-radius:0;font-size:16px;font-weight:600}
.stepper input::-webkit-inner-spin-button,.stepper input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.stepper :focus-visible{outline-offset:-3px}
.note{font-size:13px;color:var(--faint);line-height:1.5;margin-top:7px}
#modeBlock{border-top:1px solid var(--line);padding-top:15px;margin-top:18px}
#mode{display:grid;grid-template-columns:minmax(0,1fr);gap:5px}
#mode button{font-size:13px;padding:7px 10px;font-weight:600;line-height:1.35;justify-content:flex-start;gap:9px;text-align:left;white-space:normal;overflow-wrap:anywhere}
#mode button::before{content:"";box-sizing:border-box;width:14px;height:14px;border:1px solid #968e77;border-radius:50%;flex:none}
#mode button[aria-pressed=true]::before{border-color:var(--pine);background:var(--pine);box-shadow:inset 0 0 0 3px #dce9dc}
#mode button[aria-pressed=true]{background:#dce9dc;color:#133f32;border-color:#577d66}
#modeHelp,#rollHelp,#modifierHelp{text-wrap:pretty}
#modifierHelp{padding:9px 11px;background:#f5f2e7;border-radius:7px;color:var(--ink);margin-top:10px}
#modifierHelp summary{cursor:pointer;color:var(--moss);font-weight:650}
#modifierHelp p{margin-top:7px}
#modifierHelp summary:focus-visible{outline:2px solid #bc862b;outline-offset:3px}
#output{display:grid;gap:16px}
#review{background:linear-gradient(130deg,#193f34,#234e40);color:#fffdfa;padding:19px 24px;border:1px solid #073226}
#review .kicker{color:var(--gold)}
#statusLine{margin:8px 0 6px;display:flex;align-items:center;gap:12px;justify-content:space-between}
#status{font:normal 25px/1.14 var(--serif)}
#tier{display:flex;align-items:center;gap:9px;flex:none;font-size:13px;color:#f5e9c9}
#marks{display:flex;gap:4px;align-items:center}
#marks i{display:block;background:#fff1c42f;width:11px;height:7px;transform:skewX(-15deg)}
#marks i.on{background:#e7bc77}
#insight{font-size:13px;color:#d7e2d5;line-height:1.45}
#guard{background:#fff2d9;border:1px solid #cfb68a;border-radius:10px;padding:13px 19px;color:#623d21}
#guard label{display:flex;align-items:center;gap:9px;color:inherit;font-size:14px;margin:0}
#guard input{flex:none;margin:0;width:18px;height:18px;accent-color:var(--rust)}
#hint{font-size:13px;margin:5px 0 0 27px}
.message{position:relative;padding:23px 26px 21px;overflow:hidden}
.message:before{content:"";height:3px;background:linear-gradient(to right,#bc9759,#edddba 62%,#bc9759);position:absolute;top:0;left:0;right:0}
.messageHead{padding-bottom:15px;border-bottom:1px solid var(--line)}
.prose{font:18px/1.56 var(--serif);color:#28332b;overflow-wrap:anywhere;white-space:pre-line}
.prose p+p{margin-top:.86em}
.message .prose{padding:18px 0 21px}
.actions{border-top:1px solid var(--line);padding-top:16px;display:flex;gap:9px;flex-wrap:wrap}
.actions button{font-size:14px;font-weight:600}
.primary{background:var(--pine);color:#fffaf0;border-color:var(--pine)}
.primary:hover{background:#275242;border-color:#275242}
#copyNotice{font-size:13px;color:var(--moss);padding-top:7px}
#copyNotice:empty{display:none}
#player{min-height:100vh;display:grid;align-content:center;padding:75px 0}
#return{position:absolute;top:20px;left:max(16px,4vw);background:transparent;border-color:#ada995;color:var(--pine)}
#return:hover{background:#fffaf0}
#playerText{font-size:clamp(21px,2.3vw,28px);width:min(770px,calc(100% - 48px));margin:auto;line-height:1.65}
.rule{display:flex;gap:15px;margin:2rem auto;align-items:center;width:min(300px,65vw);justify-content:center;color:#997346}
.rule:before,.rule:after{content:"";height:1px;flex:1;background:currentColor}
.rule span{width:8px;height:8px;background:currentColor;transform:rotate(45deg)}
@media (max-width:1010px){
 .wrap{width:calc(100% - 36px)}
 #sceneBar{display:block;padding:14px 0}
 #presets{margin-top:7px;gap:6px}
 #presets button{font-size:13px;padding:6px 8px}
 #controls,.message,#review{padding:18px}
 .grid{gap:14px;grid-template-columns:minmax(350px,.95fr) minmax(0,1.2fr)}
 #statusLine{flex-wrap:wrap;gap:7px}
 .row{gap:9px}
 #marks i{width:8px}
 .row.skill{grid-template-columns:minmax(0,1fr) 114px}
}
@media (max-width:775px){
 .grid{grid-template-columns:1fr}
 .wrap{width:min(600px,calc(100% - 28px))}
 #seal{display:none}
 header .wrap{gap:7px;min-height:130px;padding-block:18px}
 header .kicker{font-size:10px}
 #woods{opacity:.38;width:100%}
 h1{font-size:34px;margin-top:5px}
 #intro{font-size:13px;max-width:33ch}
 .lang button{padding-inline:8px}
 #presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
 #presets button{justify-content:flex-start;font-size:13px}
 #presets button:last-child:nth-child(odd){grid-column:1/-1}
 #mode button{font-size:13px}
 .row,.field{margin-top:12px}
 .message .prose{font-size:18px}
 .actions button{flex:auto}
}
@media (max-width:410px){
 h1{font-size:28px}
 h2{font-size:23px}
 #controls,.message,#review{padding:15px}
 .row.skill{grid-template-columns:minmax(0,1fr) 99px}
 .stepper button{width:28px}
 #presets button{font-size:12px}
 select{font-size:13px;padding-left:7px}
 #mode button{font-size:12px}
}
#sceneBar{gap:10px}
#presets{gap:6px;flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-flow:column;grid-template-rows:repeat(3,minmax(0,1fr))}
#presets button{font-size:13px;padding:5px 12px;min-height:34px;justify-content:flex-start}
#presets button .ico{width:16px;height:16px}
#controls,#output{min-width:0}
#packBlock{display:grid;align-items:center;grid-template-columns:1fr auto;gap:6px 12px;background:#f5f2e7;padding:9px 12px;border-radius:8px;margin-top:13px}
#packBlock label{margin:0}
#packBlock p{grid-column:1/-1;margin:0;font-size:12px;text-wrap:pretty}
#packSize{width:80px;flex:none;background:#fffdf6;min-height:39px}
#packSize[aria-invalid="true"]{outline:2px solid var(--rust)}
#draftLabel{margin:0}
.messageHead{padding-bottom:12px}
#draftHelp{font-size:13px;line-height:1.42;color:var(--faint);margin:12px 0 9px}
#gmText{margin:0 0 13px;background:linear-gradient(#fffef8,#fdfaf0);color:var(--ink);border:1px solid #bdb399;border-radius:7px;font:17px/1.48 var(--serif);line-height:1.5;padding:12px 15px;width:100%;display:block;min-height:145px;resize:vertical;overflow:auto;white-space:pre-wrap}
#gmText:focus{outline:2px solid #537359;outline-offset:1px}
#gmText:disabled{opacity:.55}
#gmText:read-only{background:transparent;border-color:transparent;padding-inline:0}
#gmText:disabled{padding-inline:15px;border-color:var(--line);background:#f6f2ea}
#hint,#draftHelp,#decisionStatus,#draftWarning{text-wrap:pretty}
#decisionStatus{color:var(--moss);font-size:14px;line-height:1.4;margin:.9rem 0}
#draftWarning{font-size:13px;color:var(--rust);margin:0 0 9px}
#draftWarning:empty{display:none}
.actions{padding-top:12px}
.actions button{min-height:42px}
button:disabled{cursor:not-allowed;opacity:.44}
#retry{padding-inline:8px}
#playerText{white-space:pre-wrap}
#playerText:focus{outline:none}
#playerText p{margin:0}
#sentText{font:18px/1.56 var(--serif);white-space:pre-wrap;overflow-wrap:anywhere;border-left:3px solid #9da892;padding-left:14px;margin-bottom:16px}
#decision{display:flex;align-items:center;gap:7px;border-radius:7px;background:#e7eee1;margin:14px 0}
#decision[data-accepted="false"]{background:#f7ecdb}
#decisionStatus{padding:0 12px}
#guard{padding:12px 13px;margin:0 0 13px}
#gm .message{padding:20px 23px}
#gm .messageHead .kicker{display:block}
#offline{font-size:12.5px;color:var(--faint);margin:10px 0 0}
#gm .note{line-height:1.45}
#gm #review{padding-block:16px}
#gm .row>*{min-width:0}
#gm #subject{margin-top:7px}
#gm #search{background:#f7f5ec}
#gm .findHead{display:flex;gap:8px;justify-content:space-between;align-items:baseline}
#matches{font-size:12px;color:var(--faint)}
#subjectName{display:block;color:#efd2a0;margin:0 0 7px;line-height:1.25;font:20px/1.2 var(--serif)}
#nameBlock{border-left:3px solid #bd9458;padding:9px 12px;background:#f7f1df;margin-top:10px}
#nameBlock label{display:flex;gap:8px;align-items:center;cursor:pointer;margin:0}
#nameBlock input{margin:0;width:17px;height:17px;accent-color:var(--pine)}
#nameBlock p{margin:4px 0 0 25px;font-size:12px}
#gm #autoHelp{font-size:12px;margin-top:4px}
#gm .row.skill{grid-template-columns:minmax(0,1fr) 130px}
#gm .row.skill #visibility{min-height:42px}
#gm .row.skill>div:last-child{align-self:start}
#controls h2{font-size:25px}
.sr-only{width:1px;height:1px;position:absolute;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
#sceneBar{padding-block:14px}
#gm #output{position:sticky;top:10px}
@media(max-width:775px){#gm #output{position:static}}
@media (max-width:1040px){
 #presets{grid-template-columns:repeat(3,minmax(0,1fr))}#presets button{min-height:34px}
 #gm .message{padding:16px}
}
@media (max-width:620px){
 #presets{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;grid-template-rows:none}
 #presets button{font-size:12px;padding:6px 7px}
 #gm .row.skill{grid-template-columns:minmax(0,1fr) 105px}
 #playerText{font-size:21px}
 #gmText{font-size:17px}
}
@media print{
 #gm,#return,.rule{display:none!important}
 #player{display:block;padding:0}
 [hidden]{display:none!important}
}
</style>
</head>
<body>
<noscript><style>#gm,#player{display:none!important}</style><main class="wrap prose" style="padding:2rem 0"><h1>MERP-ui __VERSION__</h1><p>Ouvrez ce fichier hors ligne dans un navigateur avec JavaScript pour préparer et valider les messages.</p><p lang="en">Open this file offline in a browser with JavaScript enabled to review and approve messages.</p></main></noscript>
<svg width="0" height="0" aria-hidden="true" style="position:absolute">
 <symbol id="sendIcon" viewBox="0 0 24 24"><path d="M3 10 21 3l-7 18-3-8zM11 13 21 3"/></symbol>
 <symbol id="stopIcon" viewBox="0 0 24 24"><path d="M6 6l12 12m0-12L6 18"/></symbol>
 <symbol id="retryIcon" viewBox="0 0 24 24"><path d="M4 11a8.5 8.5 0 1 1 2 7M4 5v6h6"/></symbol>
 <symbol id="packIcon" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="17" r="4"/></symbol>
 <symbol id="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></symbol>
 <symbol id="moon" viewBox="0 0 24 24"><path d="M20 16A9.5 9.5 0 0 1 8 4a9 9 0 1 0 12 12Z"/><path d="M16 3v5m-2.5-2.5h5M21 10v2m-1-1h2"/></symbol>
 <symbol id="eye" viewBox="0 0 24 24"><path d="M1.6 12Q12-4 22.4 12Q12 28 1.6 12Z"/><circle cx="12" cy="12" r="3.7"/></symbol>
 <symbol id="copyicon" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="1.7"/><path d="M15 5V3H3v12h2"/></symbol>
 <symbol id="paw" viewBox="0 0 24 24"><g stroke="none" fill="currentColor"><ellipse cx="8.9" cy="5.9" rx="2.2" ry="3.3" transform="rotate(-9 9 6)"/><ellipse cx="15.1" cy="5.9" rx="2.2" ry="3.3" transform="rotate(9 15 6)"/><ellipse cx="3.8" cy="10.2" rx="2.1" ry="3" transform="rotate(-25 4 10)"/><ellipse cx="20.2" cy="10.2" rx="2.1" ry="3" transform="rotate(25 20 10)"/><path d="M12 10c-3 0-3 2-6.2 5-4 4-.4 8 3.3 6.3C12 20 12 20 15 21.3c3.7 1.7 7-2.3 3.2-6.3C15 12 15 10 12 10Z"/></g></symbol>
 <symbol id="star" viewBox="0 0 24 24"><path d="M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8z"/></symbol>
 <symbol id="page" viewBox="0 0 24 24"><path d="M12 6Q8 2 2 4v15q6-2 10 2 4-4 10-2V4Q16 2 12 6v15"/></symbol>
 <symbol id="adjust" viewBox="0 0 24 24"><path d="M3 5h10m5 0h3M3 12h3m5 0h10M3 19h10m5 0h3"/><circle cx="15.5" cy="5" r="2.4"/><circle cx="8.5" cy="12" r="2.4"/><circle cx="15.5" cy="19" r="2.4"/></symbol>
 <symbol id="arrow" viewBox="0 0 24 24"><path d="m10 5-7 7 7 7M3 12h18"/></symbol>
</svg>
<div id="gm">
<header>
<svg id="woods" aria-hidden="true" viewBox="0 0 930 160" preserveAspectRatio="xMaxYMax slice">
<defs>
 <linearGradient id="shadows"><stop stop-color="#13392e" stop-opacity="0"/><stop offset=".6" stop-color="#13392e" stop-opacity=".2"/><stop offset="1" stop-color="#13392e" stop-opacity=".05"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="#f4d396" stop-opacity=".24"/><stop offset="1" stop-color="#f4d396" stop-opacity="0"/></radialGradient>
 <path id="fir" d="M0 0l-2 11-2 3 2-1-2 6-3 4 4-1-3 7-5 4 6-1-4 7-5 5 7-2-5 8-6 6 11-3-4 6-9 9 12-4-4 8-12 8 17-3-7 8-13 7 23-3-1 11h8l-1-11 23 3-12-7-8-7 18 2-12-9-6-8 15 5-11-11-3-5 11 4-6-7-4-8 7 3-5-6-4-6 5 1-4-5-3-7 4 2-4-7-1-4 2 1-2-3Z"/>
</defs>
<circle cx="619" cy="64" r="138" fill="url(#glow)"/>
<circle cx="619" cy="64" r="29" fill="#ead3a0"/>
<g fill="#f5d898"><path d="M520 26l1 4 4 1-4 1-1 4-1-4-4-1 4-1Zm185 9 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/><circle cx="560" cy="18" r="1.2"/><circle cx="663" cy="31" r="1.2"/><circle cx="472" cy="54" r="1"/><circle cx="574" cy="48" r=".8"/><circle cx="756" cy="25" r="1"/></g>
<path fill="#496553" d="m274 160 106-44 35-12 78-33 52 13 32-10 28 7 94-28 43 7 50-21 59 36 79-2v87Z"/>
<path fill="#2c5143" d="m290 160 89-20 67-19 65-19 39-1 66-15 37 6 89-15 56-6 97-16 35-19v124Z"/>
<g id="forestRows"></g>
<rect width="930" height="160" fill="url(#shadows)"/>
</svg>
<div class="wrap">
<svg id="seal" aria-hidden="true" viewBox="0 0 76 90"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M38 2Q51 12 72 14V46Q70 70 38 87 6 70 4 46V14Q25 12 38 2Z"/><path fill="none" stroke="currentColor" opacity=".6" d="M38 8Q50 17 66 19V46Q65 66 38 80 11 66 10 46V19Q26 17 38 8Z"/><use href="#paw" x="16" y="20" width="44" height="44"/><path fill="currentColor" d="m38 63 2 4-2 4-2-4Z"/></svg>
<div><p class="kicker">MERP-ui __VERSION__&nbsp; · &nbsp;<span data-t="tag"></span></p><h1 data-t="title"></h1><p id="intro" data-t="intro"></p></div>
<div class="lang" role="group" aria-label="Français / English"><button lang="fr" data-lang="fr">FR</button><button lang="en" data-lang="en">EN</button></div>
</div>
</header>
<main class="wrap">
<nav id="sceneBar"><p class="kicker" data-t="examples"></p><div id="presets"></div></nav>
<div class="grid">
<section class="panel" id="controls">
<h2><svg class="ico" aria-hidden="true"><use href="#adjust"/></svg><span data-t="settings"></span></h2>
<div class="field">
 <div class="findHead"><label for="search" data-t="search"></label><span id="matches" role="status"></span></div>
 <input type="search" id="search" autocomplete="off" spellcheck="false" aria-controls="subject">
 <label class="sr-only" for="subject" data-t="subject"></label><select id="subject" autocomplete="off"></select>
</div>
<div id="nameBlock" hidden><label for="allowName"><input type="checkbox" id="allowName" autocomplete="off" aria-describedby="nameHelp"><span data-t="allowName"></span></label><p class="note" id="nameHelp" data-t="nameHelp"></p></div>
<div id="packBlock"><label for="packSize" data-t="packSize"></label><input id="packSize" aria-describedby="packHelp" min="2" max="99" inputmode="numeric" type="number" step="1" placeholder="—" autocomplete="off"><p class="note" id="packHelp" data-t="packHelp"></p></div>
<div class="field"><label for="specialty" data-t="specialty"></label><select id="specialty" aria-describedby="autoHelp"></select><p id="autoHelp" class="note"></p></div>
<div class="row skill"><div><label for="visibility" data-t="visibility"></label><select id="visibility"></select></div>
<div><label for="ranks" data-t="ranks"></label><div class="stepper"><button id="minus">−</button><input id="ranks" type="number" min="0" max="50" inputmode="numeric" step="1"><button id="plus">+</button></div></div></div>
<div id="modeBlock"><p class="label" id="modes" data-t="modes"></p><div id="mode" role="group" aria-labelledby="modes" aria-describedby="modeHelp"></div><p class="note" id="modeHelp" aria-live="polite"></p></div>
<div id="rollBlock" class="field"><label for="outcome" data-t="outcome"></label><select id="outcome" aria-describedby="rollHelp"></select><p id="rollHelp" class="note"></p>
 <details id="modifierHelp" class="note">
  <summary data-t="modifierTitle"></summary>
  <p data-t="complementary"></p>
  <p data-t="modifierExample"></p>
 </details>
</div>
</section>
<div id="output">
<aside id="review" class="panel">
<p class="kicker" data-t="gm"></p>
<strong id="subjectName"></strong>
<div id="statusLine"><h3 id="status"></h3><div id="tier"><span id="tierLabel"></span><span id="marks" aria-hidden="true"></span></div></div>
<p id="insight"></p>
</aside>
<section class="message panel">
<h2 class="messageHead"><svg class="ico" aria-hidden="true"><use href="#page"/></svg><span id="reviewTitle"></span></h2>
<div id="draft">
<p id="draftHelp" data-t="draftHelp"></p>
<aside id="guard" hidden><label for="error"><input type="checkbox" id="error" autocomplete="off"><span data-t="allow"></span></label><p id="hint" data-t="hint"></p></aside>
<label id="draftLabel" for="gmText" class="kicker" data-t="draftLabel"></label>
<textarea id="gmText" rows="7" autocomplete="off" aria-describedby="draftHelp draftWarning"></textarea>
<p id="draftWarning" role="status"></p>
<div class="actions"><button class="primary" id="send"><svg class="ico" aria-hidden="true"><use href="#sendIcon"/></svg><span data-t="send"></span></button><button id="decline"><svg class="ico" aria-hidden="true"><use href="#stopIcon"/></svg><span data-t="decline"></span></button></div>
</div>
<div id="afterReview" hidden>
<div id="decision"><p id="decisionStatus" role="status"></p></div>
<div id="sentText" hidden></div>
<div class="actions">
<button class="primary" id="read" hidden disabled><svg class="ico" aria-hidden="true"><use href="#eye"/></svg><span data-t="read"></span></button>
<button id="copy" hidden disabled><svg class="ico" aria-hidden="true"><use href="#copyicon"/></svg><span data-t="copy"></span></button>
<button id="retry"><svg class="ico" aria-hidden="true"><use href="#retryIcon"/></svg><span data-t="retry"></span></button>
</div>
<div id="copyNotice" role="status"></div>
</div>
<p id="offline" data-t="offline"></p>
</section>
</div>
</div>
</main>
</div>
<main id="player" hidden><button id="return" aria-label="Retour"><svg class="ico" aria-hidden="true"><use href="#arrow"/></svg></button>
<div class="rule" aria-hidden="true"><span></span></div>
<div class="prose" id="playerText" tabindex="-1"></div>
<div class="rule" aria-hidden="true"><span></span></div>
</main>
<script>
'use strict';
__CORE__
;(() => {
const catalogs = __CATALOGS__;
const $ = id=>document.getElementById(id);
const presets = [
  ['sun','warg','wolves',21,'absoluteFailure','clear','mixed',0],
  ['moon','warg','wolves',21,'absoluteFailure','obscured','mixed',0],
  ['paw','wolf','wolves',8,'absoluteSuccess','clear','mixed',0],
  ['eye','warg','wargs',2,'absoluteFailure','clear','mixed',0],
  ['star','warg','wargs',18,'absoluteSuccess','obscured','mixed',0],
  ['packIcon','warg','wolves',21,'absoluteFailure','clear','mixed',3],
  ['sun','andamunda','auto',6,'success','clear','mixed',0],
  ['moon','barrow-wight','auto',12,'partialSuccess','obscured','mixed',0],
  ['star','smaug','auto',21,'absoluteSuccess','clear','mixed',0]
];
const labels={
 fr:{
  tag:'Bestiaire',title:'Connaissance des créatures',intro:'Simulateur hors ligne du Meneur',
  examples:'Exemples',cases:['Sage de jour','Sage dans le noir','Sur la piste du Loup','Novice en difficulté','Expert des Ouargues','Trois bêtes','Éléphant au grand jour','Dans les Galgals','Smaug sous la Montagne'],
  settings:'Préparer la rencontre',subject:'Créature observée',visibility:'Visibilité',specialty:'Spécialisation',ranks:'Rangs',modes:'Résolution',outcome:'Résultat obtenu dans RMU',
  search:'Créature du bestiaire',placeholder:'Filtrer par nom français ou anglais…',none:'Aucune créature trouvée',tryAgain:'Modifiez votre recherche ou effacez le filtre pour retrouver tout le bestiaire.',
  allowName:'Autoriser la révélation du nom',nameHelp:'Le personnage doit reconnaître la créature à vue avec la spécialisation principale. Cochez s’il connaît aussi cet individu.',withheld:'Nom masqué. Il faut une identification avec la spécialisation principale et une visibilité normale.',named:'Individu reconnu',
  auto:'Automatique',autoHelp:'La spécialisation principale suit la créature choisie. Vous pouvez en sélectionner une autre dans la liste.',manualHelp:'Choix manuel pour cette rencontre. Changer de créature rétablit le choix automatique.',
  options:{
   subject:{wolf:'Loup',warg:'Ouargue'},
   visibility:{clear:'Normale',obscured:'Nuit noire'},
   specialty:{wolves:'Loups',wargs:'Ouargues',general:'Générale',other:'Hors domaine'},
   mode:{mixed:'Mixte · degré de savoir et observation',tiers:'Degrés de connaissance seulement · sans jet',roll:'Observation seule (avec jet)'},
   outcome:{absoluteFailure:'Échec absolu',failure:'Échec',partialSuccess:'Succès partiel',success:'Succès',absoluteSuccess:'Succès absolu'}
  },
  help:{
   mixed:'Votre personnage se souvient de ce qu’il a appris. Le jet détermine ce qu’il remarque au cours de la rencontre. Un échec ne lui fait pas oublier ce qu’il sait déjà.',
   tiers:'Le personnage se fie à ses connaissances. Aucun dé n’est lancé et aucun modificateur ne s’applique.',
   roll:'Seul le résultat du jet détermine ce que le personnage perçoit et reconnaît. Même un Sage doit réussir son jet.'
  },
  onSight:'En mode mixte ou sans jet, un personnage qui a atteint le degré de Sage dans la spécialisation appropriée reconnaît la créature à vue.',
  inDark:'Dans le noir, même un Sage doit obtenir au moins un succès pour identifier la créature. Le Meneur décide si les circonstances justifient un malus et en fixe la valeur.',
  noRollDark:'Si vous choisissez de jouer sans jet dans le noir, le personnage conserve ses connaissances, mais il lui est impossible d’identifier la créature. Aucun modificateur n’est alors demandé.',
  rollHelp:'Sélectionnez le résultat final obtenu dans RMU, une fois les modificateurs appliqués.',
  noRelated:'Cette spécialisation ne suffit pas pour identifier la créature sans jet.',
  related:'Cette spécialisation exige un succès absolu pour identifier la créature.',
  unrelated:'Cette spécialisation ne permet aucune identification.',
  modifierTitle:'Modificateur(s) · exemple de calcul',
  complementary:'Avec l’accord du Meneur, vous pouvez vous appuyer sur d’autres compétences de Connaissance en rapport avec la scène. Comptez 100 % des rangs de la première compétence complémentaire, 50 % de ceux de la deuxième et 25 % de ceux de la troisième. Continuez à diviser ce pourcentage par deux pour chaque compétence suivante.',
  modifierExample:'Le Meneur a fixé un malus de −40 et autorisé trois compétences complémentaires. 8 rangs à 100 % donnent +8. 6 rangs à 50 % donnent +3. 4 rangs à 25 % donnent +1. Le bonus atteint +12. Saisissez −28 dans « Autre Modificateur ». Le malus de −40 est déjà compris dans ce total.',
  gm:'Vue du Meneur',yes:'Créature identifiée',no:'Identification incertaine',tier:'Degré',knowledge:['savoir','savoirs'],observations:['observation','observations'],
  packSize:'Nombre de bêtes (facultatif)',packHelp:'Si un seul Ouargue se dissimule parmi les loups, indiquez le nombre total de bêtes, Ouargue compris. Pour deux loups et un Ouargue, saisissez 3. Dans les autres cas, laissez ce champ vide. Dans le noir, le nombre de bêtes reste secret.',badPack:'Entrez un nombre entier entre 2 et 99 ou laissez ce champ vide.',
  message:'Validation du Meneur',draftHelp:'Relisez et modifiez le texte à votre guise. Chaque changement de situation crée un nouveau brouillon.',draftLabel:'Brouillon privé',send:'Envoyer au joueur',decline:'Ne pas envoyer',retry:'Réessayer',empty:'Écrivez un message ou choisissez de ne pas l’envoyer.',
  sentTitle:'Message validé',refusedTitle:'Envoi refusé',sent:'Seul ce texte figure dans la vue joueur.',declined:'Aucun message ne sera visible par le joueur.',offline:'Simulation locale uniquement. Aucun message ne quitte votre navigateur.',
  read:'Vue joueur',copy:'Copier le texte',copied:'Texte copié.',selected:'Texte sélectionné. Utilisez Ctrl+C ou ⌘C pour le copier.',
  allow:'Inclure la fausse piste',hint:'Chaque version conserve vos retouches. Décochez pour retrouver la version sans fausse piste.',
  back:'Retour à la vue du Meneur',minus:'Retirer un rang',plus:'Ajouter un rang'
 },
 en:{
  tag:'Bestiary',title:'Creature lore',intro:'Offline simulator for the GM',
  examples:'Examples',cases:['Sage in daylight','Sage in the dark','Tracking a wolf','Novice in trouble','Warg expert','Three beasts','Elephant in daylight','In the Barrow-downs','Smaug under the Mountain'],
  settings:'Prepare an encounter',subject:'Creature observed',visibility:'Visibility',specialty:'Specialisation',ranks:'Ranks',modes:'Resolution',outcome:'Result in RMU',
  search:'Bestiary entry',placeholder:'Filter by English or French name…',none:'No matching creature',tryAgain:'Try another name or clear the filter to see the whole bestiary.',
  allowName:'Allow the name to be revealed',nameHelp:'The character must recognise the creature by sight using the primary specialisation. Tick if they also know this individual.',withheld:'Name withheld. The character must identify the creature in clear conditions using the primary specialisation.',named:'Individual recognised',
  auto:'Automatic',autoHelp:'The primary specialisation follows the selected creature. You can choose another from the list.',manualHelp:'Manual choice for this encounter. Changing creature restores automatic selection.',
  options:{
   subject:{wolf:'Wolf',warg:'Warg'},
   visibility:{clear:'Clear',obscured:'Pitch dark'},
   specialty:{wolves:'Wolves',wargs:'Wargs',general:'General',other:'Unrelated'},
   mode:{mixed:'Mixed · knowledge tier and observation',tiers:'Knowledge tiers only · no roll',roll:'Observation only (with a roll)'},
   outcome:{absoluteFailure:'Absolute Failure',failure:'Failure',partialSuccess:'Partial Success',success:'Success',absoluteSuccess:'Absolute Success'}
  },
  help:{
   mixed:'Your character recalls what they have learnt. The roll determines what they notice during the encounter. Failure does not erase what they already know.',
   tiers:'The character relies on what they already know. No dice are rolled and no modifiers apply.',
   roll:'The roll alone determines what the character perceives and recognises. Even a Sage must succeed on the roll.'
  },
  onSight:'In mixed mode or without a roll, a character who has reached the Sage tier in the relevant specialisation recognises the creature on sight.',
  inDark:'In pitch darkness, even a Sage needs at least a Success to identify the creature. The GM decides whether the circumstances warrant a penalty and, if so, how large it should be.',
  noRollDark:'If you choose to play without a roll in pitch darkness, the character retains their knowledge but cannot identify the creature. No modifier is requested.',
  rollHelp:'Select the final result in RMU after applying any modifiers.',
  noRelated:'This specialisation is insufficient to identify the creature without a roll.',
  related:'This specialisation requires an Absolute Success to identify the creature.',
  unrelated:'This specialisation cannot identify the creature.',
  modifierTitle:'Modifier(s) · worked example',
  complementary:'With the GM’s approval, you may draw on other Lore skills relevant to the encounter. Count 100% of the ranks in the first complementary skill, 50% of those in the second and 25% of those in the third. Halve the percentage again for each additional skill.',
  modifierExample:'The GM has set a −40 penalty and approved three complementary skills. 8 ranks at 100% give +8. 6 ranks at 50% give +3. 4 ranks at 25% give +1. The bonus comes to +12. Enter −28 in “Other Modifier”. This total already includes the −40 penalty.',
  gm:'GM view',yes:'Creature identified',no:'Identification uncertain',tier:'Tier',knowledge:['known fact','known facts'],observations:['observation','observations'],
  packSize:'Pack size (optional)',packHelp:'If a single Warg is hiding among wolves, enter the total number of beasts, including the Warg. For two wolves and one Warg, enter 3. Otherwise, leave this field blank. In darkness, the size of the pack remains a secret.',badPack:'Enter a whole number from 2 to 99 or leave the field blank.',
  message:'GM approval',draftHelp:'Review and edit the text as you see fit. Changing the encounter creates a new draft.',draftLabel:'Private draft',send:'Send to player',decline:'Do not send',retry:'Try again',empty:'Write a message or choose not to send it.',
  sentTitle:'Message approved',refusedTitle:'Message withheld',sent:'Only this text appears in the player view.',declined:'The player will see no message.',offline:'Local simulation only. No message leaves your browser.',
  read:'Player view',copy:'Copy text',copied:'Text copied.',selected:'Text selected. Press Ctrl+C or ⌘C to copy it.',
  allow:'Include the false lead',hint:'Edits are kept separately for each version. Untick the box to return to the version without the false lead.',
  back:'Back to GM view',minus:'Remove one rank',plus:'Add one rank'
 }
};
const fields=['subject','specialty','ranks','outcome','visibility','mode','packSize'];
const state={lang:'fr',allowName:false};
const pilot=k=>k==='wolf'||k==='warg';
const primary=k=>pilot(k)?(k==='wolf'?'wolves':'wargs'):loreIndex[k].primary;
const local=pair=>pair[state.lang==='fr'?0:1];
const entryName=k=>pilot(k)?labels[state.lang].options.subject[k]:local(loreIndex[k].name);
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const searchIndex=Object.fromEntries(['wolf','warg',...Object.keys(loreIndex)].map(k=>{
 const names=pilot(k)?[labels.fr.options.subject[k],labels.en.options.subject[k],k==='wolf'?'Loup gris Grey Wolf Draugwath':'']:loreIndex[k].name;
 return [k,fold([...names,k].join(' '))];
}));
let subjects=[],filtered=[],automatic=false;
function updateSubjects(){
 const words=fold($('search').value||'').split(' ');
 filtered=subjects.filter(k=>words.every(w=>searchIndex[k].includes(w)));
 const select=$('subject');
 select.replaceChildren(...(filtered.length?filtered.map(k=>new Option(entryName(k),k)):[new Option(labels[state.lang].none,'')]));
 select.disabled=!filtered.length;
 select.value=filtered.includes(state.subject)?state.subject:filtered[0]||'';
 $('matches').textContent=filtered.length+' / '+subjects.length;
}
function updateSpecialties(){
 const t=labels[state.lang],k=state.subject,main=primary(k);
 const options=pilot(k)?Object.entries(t.options.specialty):
  [...new Set([main,...loreIndex[k].related])].map(skill=>[skill,local(fieldLabels[skill])]).concat([['other',t.options.specialty.other]]);
 const autoName=options.find(([skill])=>skill===main)[1];
 $('specialty').replaceChildren(new Option(t.auto+' · '+autoName,'auto'),...options.map(([val,name])=>new Option(name,val)));
 $('specialty').value=automatic?'auto':state.specialty;
 $('autoHelp').textContent=automatic?t.autoHelp:t.manualHelp;
}
function pickSubject(key){
 if(!key)return;
 state.subject=key;state.specialty=primary(key);automatic=true;state.allowName=false;
 render();
}
let approved=null, savedScroll=0, reviewing=true, validPack=true, canOffer=false;
let drafts=['',''], variant=0;
const appTitle=document.title;
function button(title,click,icon) {
 const b=document.createElement('button');
 if(icon) b.innerHTML='<svg class="ico" aria-hidden="true"><use href="#'+icon+'"/></svg>';
 const span=document.createElement('span');span.textContent=title;b.append(span);
 b.onclick=click;return b;
}
function pressed(b,on){b.setAttribute('aria-pressed',String(on))}
function setPreset(i){
 fields.forEach((key,j)=>state[key]=presets[i][j+1]);
 automatic=state.specialty==='auto';
 if(automatic)state.specialty=primary(state.subject);
 state.allowName=false;
 $('search').value='';updateSubjects();render();
}
function clearDelivery(){
 approved=null;
 $('playerText').textContent='';
 $('sentText').textContent='';
 $('sentText').hidden=true;
 $('copyNotice').textContent='';
 $('decisionStatus').textContent='';
 for (const id of ['read','copy']) {$(id).hidden=true;$(id).disabled=true}
 $('player').hidden=true;$('gm').hidden=false;
 document.title=appTitle;
}
function validateDraft(){
 const t=labels[state.lang];
 const empty=!$('gmText').value.trim();
 $('send').disabled=!reviewing||!filtered.length||!validPack||empty;
 $('draftWarning').textContent=!validPack?t.badPack:empty?t.empty:'';
}
function showDraft(){
 $('gmText').value=drafts[variant];
 $('gmText').scrollTop=0;
 if($('gmText').scrollHeight){
  $('gmText').style.height='auto';
  $('gmText').style.height=Math.min(366,$('gmText').scrollHeight+5)+'px';
 }
 validateDraft();
}
function render(preserveInput=false){
 const t=labels[state.lang];
 clearDelivery();
 const inPilot=pilot(state.subject);
 const named=!inPilot&&loreIndex[state.subject].named;
 if(!named)state.allowName=false;
 $('nameBlock').hidden=!named||!filtered.length;
 $('allowName').checked=state.allowName;
 $('allowName').disabled=!named||!filtered.length;
 $('subjectName').textContent=filtered.length?entryName(state.subject):'';
 reviewing=true;
 $('draft').hidden=false;
 $('afterReview').hidden=true;
 $('reviewTitle').textContent=t.message;
 $('error').checked=false;variant=0;
 if(state.subject!=='warg')state.packSize=0;
 $('packBlock').hidden=!filtered.length||state.subject!=='warg';
 if(!preserveInput)$('packSize').value=state.packSize||'';
 validPack= !preserveInput || (!$('packSize').validity?.badInput && ($('packSize').value==='' || state.packSize!==0));
 $('packSize').setAttribute('aria-invalid',String(!validPack));
 $('gmText').disabled=!validPack;
 fields.forEach(k=>{if(k!=='mode'&&k!=='packSize'&&k!=='specialty')$(k).value=state[k]});
 updateSpecialties();
 $('specialty').disabled=!filtered.length;
 [...$('mode').children].forEach(b=>pressed(b,b.dataset.mode===state.mode));
 [...$('presets').children].forEach((b,i)=>pressed(b,filtered.length>0&&!state.allowName&&fields.every((k,j)=>presets[i][j+1]===(k==='specialty'&&automatic?'auto':state[k]))));
 const noRoll=state.mode==='tiers', dark=state.visibility==='obscured';
 const unrelated=state.specialty==='other';
 const related=inPilot?state.specialty==='general':!unrelated && state.specialty!==primary(state.subject);
 const help=[noRoll&&dark?t.noRollDark:t.help[state.mode]];
 if(dark&&!noRoll&&!unrelated)help.push(t.inDark);
 if(unrelated)help.push(t.unrelated);
 else if(related && !(noRoll&&dark))help.push(noRoll?t.noRelated:t.related);
 else if(!related&&!dark&&state.mode!=='roll')help.push(t.onSight);
 $('modeHelp').textContent=help.join(' ');
 $('rollBlock').hidden=noRoll;
 $('outcome').disabled=noRoll;
 $('modifierHelp').hidden=noRoll;
 if(noRoll)$('modifierHelp').open=false;
 $('rollHelp').textContent=noRoll?'':t.rollHelp;
 if(!filtered.length){
  reviewing=canOffer=false;drafts=['',''];$('draft').hidden=true;$('gmText').value='';
  $('status').textContent=t.none;$('tierLabel').textContent='';$('marks').innerHTML='';
  $('insight').textContent=t.tryAgain;$('send').disabled=true;return;
 }
 if(!validPack){
  $('guard').hidden=true;canOffer=false;
  $('status').textContent=t.packSize;$('tierLabel').textContent='';$('marks').innerHTML='';
  $('insight').textContent=t.badPack;drafts=['',''];showDraft();return;
 }
 const result=inPilot?resolveSpecies({catalogs,...state}):resolveBestiary({catalogs:catalogs.bestiary,...state});
 canOffer=result.needsReview && result.text!==result.safeText;
 $('guard').hidden=!canOffer;
 $('status').textContent=t[result.named?'named':result.identified?'yes':'no'];
 $('nameHelp').textContent=state.allowName&&!result.named?t.withheld:t.nameHelp;
 const tierNames=state.lang==='fr'?['Non formé','Novice','Étudiant','Savant','Expert','Sage']:speciesTiers;
 $('tierLabel').textContent=tierNames[result.tier]+' · '+result.tier+'/5';
 $('marks').innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i<result.tier?'on':'')+'"></i>').join('');
 const count=(keys,words)=>keys.length+' '+words[Number(state.lang==='fr'?keys.length>1:keys.length!==1)];
 const observed=result.observedKeys.filter(k=>!k.endsWith('.id'));
 $('insight').textContent=[count(result.knownKeys,t.knowledge),count(observed,t.observations)].join('  ·  ');
 drafts=[result.safeText,canOffer?result.text:result.safeText];
 showDraft();
}
function localise(lang){
 state.lang=lang;state.allowName=false;document.documentElement.lang=lang;
 const t=labels[lang];
 $('search').placeholder=t.placeholder;
 const collator=new Intl.Collator(lang,{sensitivity:'base'});
 subjects=Object.keys(searchIndex).sort((a,b)=>collator.compare(entryName(a),entryName(b)));
 updateSubjects();
 document.querySelectorAll('[data-lang]').forEach(b=>pressed(b,b.dataset.lang===lang));
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t[el.dataset.t]);
 for(const k of ['minus','plus','return'])$(k).setAttribute('aria-label',t[k==='return'?'back':k]);
 for(const [key,values] of Object.entries(t.options)){
  if(['mode','subject','specialty'].includes(key))continue;
  $(key).replaceChildren(...Object.entries(values).map(([val,txt])=>new Option(txt,val)));
 }
 $('presets').replaceChildren(...presets.map(([icon],i)=>button(t.cases[i],()=>setPreset(i),icon)));
 $('mode').replaceChildren(...Object.entries(t.options.mode).map(([val,txt])=>{
  const b=button(txt,()=>{state.mode=val;render()});b.dataset.mode=val;return b;
 }));
 render();
}
$('search').oninput=()=>{
 const wasEmpty=!filtered.length;
 updateSubjects();
 if(!filtered.length)render();
 else if(!filtered.includes(state.subject)||wasEmpty)pickSubject(filtered[0]);
};
$('subject').onchange=()=>pickSubject($('subject').value);
$('specialty').onchange=()=>{
 automatic=$('specialty').value==='auto';
 state.specialty=automatic?primary(state.subject):$('specialty').value;
 render();
};
$('allowName').onchange=()=>{state.allowName=!$('allowName').disabled&&$('allowName').checked;render()};
for(const k of ['visibility','outcome'])$(k).onchange=()=>{if($(k).disabled)return;state[k]=$(k).value;render()};
function setRanks(n){state.ranks=Math.min(50,Math.max(0,Math.trunc(n)||0));render()}
$('minus').onclick=()=>setRanks(state.ranks-1);
$('plus').onclick=()=>setRanks(state.ranks+1);
$('ranks').oninput=()=>{if($('ranks').value!=='')setRanks($('ranks').valueAsNumber)};
$('ranks').onchange=()=>setRanks($('ranks').valueAsNumber);
$('packSize').oninput=()=>{
 const value=$('packSize').value;
 const n=Number(value);
 state.packSize=validPackSize(n)?n:0;
 render(true);
};
$('error').onchange=()=>{
 if(!reviewing||!canOffer)return;
 drafts[variant]=$('gmText').value;
 variant=Number($('error').checked);
 showDraft();
};
$('gmText').oninput=()=>{
 if(!reviewing)return;
 drafts[variant]=$('gmText').value;validateDraft();
};
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>localise(b.dataset.lang));
function decide(send) {
 if(!reviewing)return;
 const text=$('gmText').value;
 if(send&&(!validPack||!text.trim()))return;
 clearDelivery();
 const t=labels[state.lang];
 reviewing=false;
 $('reviewTitle').textContent=send?t.sentTitle:t.refusedTitle;
 $('decision').dataset.accepted=String(send);
 $('decisionStatus').textContent=send?t.sent:t.declined;
 $('draft').hidden=true;
 $('guard').hidden=true;
 $('afterReview').hidden=false;
 $('gmText').value='';drafts=['',''];
 if(send){
  approved=text;
  $('sentText').textContent=text;$('sentText').hidden=false;
  for(const id of ['read','copy']) {$(id).hidden=false;$(id).disabled=false}
 }
 $(send?'read':'retry').focus({preventScroll:true});
}
$('send').onclick=()=>decide(true);
$('decline').onclick=()=>decide(false);
$('retry').onclick=()=>{state.allowName=false;render();$('gmText').focus({preventScroll:true})};
$('read').onclick=()=>{
 if(reviewing||approved===null)return;
 savedScroll=window.scrollY;
 $('playerText').textContent=approved;
 document.title='MERP-ui';
 $('gm').hidden=true;$('player').hidden=false;
 $('return').focus({preventScroll:true});window.scrollTo(0,0);
};
$('return').onclick=()=>{
 $('player').hidden=true;$('gm').hidden=false;
 $('playerText').textContent='';document.title=appTitle;
 $('read').focus({preventScroll:true});window.scrollTo(0,savedScroll);
};
document.addEventListener('keydown',e=>{if(!$('player').hidden&&e.key==='Escape')$('return').click()});
$('copy').onclick=async()=>{
 if(reviewing||approved===null)return;
 const t=labels[state.lang],text=approved;
 try {await navigator.clipboard.writeText(text);if(approved===text)$('copyNotice').textContent=t.copied;return}catch{}
 if(approved!==text)return;
 const range=document.createRange();range.selectNodeContents($('sentText'));
 const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
 try{if(document.execCommand('copy')){selection.removeAllRanges();$('copyNotice').textContent=t.copied;return}}catch{}
 $('copyNotice').textContent=t.selected;
};
let trees='';
for(let row=0;row<3;row++){
 const fill=['#244839','#173e32','#10342c'][row];
 for(let x=370+row*38;x<965;x+=7+row*7){
  const h=(row===2?50:22)+Math.sin(x*3.4)*8+Math.cos(x*.79)*6+Math.max(0,x-630)*.14;
  const y=142+row*15-Math.sin(x*.031)*5;
  trees+='<use fill="'+fill+'" href="#fir" transform="translate('+x+' '+(y-h)+') scale('+(h*.007)+' '+(h*.01)+')"/>';
 }
}
$('forestRows').innerHTML=trees;
fields.forEach((key,j)=>state[key]=presets[5][j+1]);
$('search').value='';
localise('fr');
})();
</script>
</body>
</html>
"""

def inline(name, allowed=()):
    raw = (ROOT/'scripts/merp-rmu'/name).read_text(encoding='utf-8')
    def drop(match):
        if match.group(1) not in allowed:
            raise ValueError(f'Unexpected dependency in {name}')
        return ''
    raw = re.sub(r'''^\s*import\s*\{[^}]+\}\s*from\s*['"]\./([^'"]+)['"]\s*;?''',drop,raw,flags=re.M)
    core = re.sub(r'^(\s*)export\s+',r'\1',raw, flags=re.M)
    if re.search(r'^\s*import\b',core,re.M) or '</script' in core.lower():
        raise ValueError(f'Cannot inline {name}')
    return core

def build():
    dependencies=('species-core.js','bestiary-index.js')
    core = '\n'.join([*(inline(name) for name in dependencies),inline('bestiary-core.js',dependencies)])
    catalogs = {key:json.loads((ROOT/f'editorial/lore/{key}.json').read_text(encoding='utf-8')) for key in ('wolf','warg','bestiary')}
    if len(catalogs['bestiary']['scenes'])!=281:
        raise ValueError('Incomplete bestiary')
    packed = json.dumps(catalogs, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c')
    output = PAGE.replace('__VERSION__', VERSION).replace('__CORE__',core).replace('__CATALOGS__',packed)
    OUT.write_text(output,encoding='utf-8')
    print(OUT,OUT.stat().st_size)

if __name__ == '__main__':
    build()
