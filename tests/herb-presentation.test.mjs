import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isHerbSectionHeading, readHerbPresentation, herbPreviewText,
  summaryForNativePreview, polishHerbSheet, polishHerbInventory
} from "../scripts/merp-rmu/herb-presentation.js";

// Minimal DOM fixture for the actual parser and inventory pass. The production
// code delegates HTML parsing and escaping to a native inert <template>.
const FR_TITLE = "Description botanique";
const EN_TITLE = "Botanical description";
const FR_PROPS = "Propriétés et usages";
const EN_PROPS = "Properties and uses";
const botFr = "Plante minuscule de la taille d'un doigt.";
const botEn = "A tiny finger-sized plant.";
const effectFr = "La feuille double temporairement la force du personnage pendant 1 à 10 rounds.";
const effectEn = "The leaf temporarily doubles the character’s strength for 1–10 rounds.";
const frHtml = "<h3>"+FR_TITLE+"</h3><p>"+botFr+"</p><h3>"+FR_PROPS+"</h3><p>"+effectFr+"</p>";
const enHtml = "<h3>"+EN_TITLE+"</h3><p>"+botEn+"</p><h3>"+EN_PROPS+"</h3><p>"+effectEn+"</p>";
function fragment(title, botanical, properties, effect) {
  const block = (textContent, heading = false) => ({textContent, matches: () => heading, nextElementSibling: null});
  const nodes=[block(title,true), block(botanical), block(properties,true), block(effect)];
  nodes.forEach((node,i)=>node.nextElementSibling=nodes[i+1]??null);
  return {querySelectorAll: () => [nodes[0],nodes[2]], textContent: nodes.map(n=>n.textContent).join("")};
}
const fragments = new Map([
  [frHtml,fragment(FR_TITLE,botFr,FR_PROPS,effectFr)],
  [enHtml,fragment(EN_TITLE,botEn,EN_PROPS,effectEn)]
]);
function docFor(nodes = []) {
  return {
    createElement(tag) {
      assert.equal(tag,"template");
      return {set innerHTML(html) {this.content=fragments.get(html)??{querySelectorAll:()=>[],textContent:"unstructured"};}};
    },
    createTreeWalker(_root, show) {
      assert.equal(show,4);
      let i=0;
      return {currentNode:null,nextNode(){this.currentNode=nodes[i++];return this.currentNode;}};
    }
  };
}

test("all four headings are recognised in FR and EN, and arbitrary sheet labels are excluded", () => {
  for (const name of [FR_TITLE,"Habitat et recherche","Caractéristiques sensorielles",FR_PROPS,
    EN_TITLE,"Habitat and gathering","Sensory characteristics",EN_PROPS]) assert.equal(isHerbSectionHeading(name),true);
  assert.equal(isHerbSectionHeading("DESCRIPTION"),false);
  assert.equal(isHerbSectionHeading("Coût / Poids"),false);
});

test("current notes yield the properties excerpt in both languages; plain notes are unchanged", () => {
  const doc=docFor();
  const fr=readHerbPresentation(frHtml,doc);
  const en=readHerbPresentation(enHtml,doc);
  assert.equal(fr.summary,effectFr);
  assert.equal(en.summary,effectEn);
  assert.equal(readHerbPresentation("<p>Plain old description</p>",doc),null);
  assert.match(summaryForNativePreview("Description botaniquePlante minuscule...",[fr]),/^La feuille double/);
  assert.match(summaryForNativePreview("Botanical description A tiny finger-siz…",[en]),/^The leaf temporarily/);
});

test("preview matching is conservative and keeps native length", () => {
  const record=readHerbPresentation(frHtml,docFor());
  assert.equal(summaryForNativePreview("Description botanique",[record]),null);
  assert.equal(summaryForNativePreview("Description botaniqueAutre plante...",[record]),null);
  assert.equal(summaryForNativePreview("Description botaniquePlante minuscule...",[record,{...record,summary:"Other uses"}]),null);
  assert.match(herbPreviewText(effectFr,"Description botaniquePlante minuscule..."),/…$/u);
  assert.ok(herbPreviewText(effectFr,"Description botaniquePlante minuscule...").length<=38);
});

test("only the plain herb inventory text changes; IDs, non-herbs and rich editor nodes are preserved", () => {
  const sheet={};
  const item=(id,type,notes)=>({id,type,system:{notes}});
  const herbs=[item("fr","herb",frHtml),item("en","herb",enHtml),item("other","equipment",frHtml)];
  function textNode(value,id,skip=false) {
    const parent={closest:()=>skip?{}:null,parentElement:sheet,matches:()=>false,getAttribute:name=>name==="data-item-id"?id:null};
    return {nodeValue:value,parentElement:parent};
  }
  const nativeFr="Description botaniquePlante minuscule...";
  const nativeEn="Botanical descriptionA tiny finger-siz...";
  const fr=textNode(nativeFr,"fr"), en=textNode(nativeEn,"en"), other=textNode(nativeFr,"other"),
    editor=textNode(nativeFr,"fr",true), fallback=textNode(nativeFr,null);
  sheet.ownerDocument=docFor([fr,en,other,editor,fallback]);
  const actor={items:{contents:herbs}};
  const before=JSON.stringify(actor);
  assert.equal(polishHerbInventory(actor,sheet),3);
  assert.match(fr.nodeValue,/^La feuille double/); assert.match(en.nodeValue,/^The leaf temporarily/);
  assert.equal(other.nodeValue,nativeFr); assert.equal(editor.nodeValue,nativeFr);
  assert.equal(fallback.nodeValue,fr.nodeValue); assert.equal(JSON.stringify(actor),before);
  assert.equal(polishHerbInventory(actor,sheet),0);
});

test("heading classes are confined to herb sections, and live editor DOM is left alone", () => {
  const heading=(textContent,editing=false)=>({textContent,closest:()=>editing?{}:null,classList:new Set()});
  const title=heading(FR_TITLE), unrelated=heading("Herb"), live=heading(EN_PROPS,true);
  const root={classList:new Set(),querySelectorAll:()=>[title,unrelated,live]};
  polishHerbSheet(root);
  assert.ok(root.classList.has("merp-ui-herb-sheet"));
  assert.ok(title.classList.has("merp-ui-herb-section-heading"));
  assert.equal(unrelated.classList.size,0); assert.equal(live.classList.size,0);
  const css = readFileSync(new URL("../styles/merp-content-components.css",import.meta.url),"utf8");
  assert.match(css,/\.merp-ui-herb-sheet\s+:is\([\s\S]*?\.merp-ui-herb-section-heading[\s\S]*?font-weight:\s*700\s*!important/);
  assert.match(css,/font-synthesis:\s*weight\s*!important/);
  const entry = readFileSync(new URL("../scripts/merp-ui.js",import.meta.url),"utf8");
  assert.match(entry,/enhanceMerpHerbPresentation\(app, html, getApplicationRoots\)/);
  assert.match(entry,/Hooks\.on\("renderApplicationV2", renderMerpHerbPresentation\)/);
});
