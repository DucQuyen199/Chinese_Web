// Snapshot the published catalogue for a new migration. Never edit an applied migration.
import { readFileSync, writeFileSync } from 'node:fs';
import { makeDeck, starts } from './src/features/study/courseData.ts';
const read = name => JSON.parse(readFileSync(new URL('./catalog/' + name + '.json', import.meta.url)));
const rows = [];
const terms = [];
const norm = s => s.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\p{M}\s]/gu,'').replaceAll('đ','d').replace(/[.!?。！？]$/, '');
function term(lang, id, lesson, fields, body) {
  const keys = fields.filter(Boolean).map(norm);
  const quoted = [keys, body].map(value => {
    const text = JSON.stringify(value);
    if (text.includes('$study$')) throw Error('Invalid delimiter');
    return '$study$' + text + '$study$';
  });
  terms.push("('" + lang + "'," + id + "," + lesson + "," + quoted.join(',') + ")");
}
const add = (lang, kind, n, value) => {
  const json = JSON.stringify(value);
  if (!json || json.includes('$study$')) throw Error(kind + n);
  rows.push("('" + lang + "','" + kind + "'," + n + ",$study$" + json + "$study$)");
};
const world = read('world'), extra = read('worldExtra'), pairs = read('worldPairs');
const dialogs = read('dialogs');
const cards = new Map([...world.flatMap(l => l.cards), ...dialogs.extra].map(c => [c.id, c]));
const dialog = i => dialogs.pairs[i].map(id => cards.get(id));
const meta = world.map((l,i) => ({
  title:l.title, ids:l.cards.map(c => c.id), extra:extra[i].map(c => c.id),
  word:Object.fromEntries(['en','ja','ko'].map(lang=>[lang,l.cards[0][lang]])),
}));
const examplesByTitle = read('courseExamples');
Object.values(examplesByTitle).forEach((v,i)=>add('zh','example',i+1,v));
const preview = { lessons:meta.map(({title,ids,extra})=>({title,ids,extra})) };
writeFileSync(new URL('./src/data/studyIndex.json', import.meta.url), JSON.stringify(preview)+'\n');
const situations = read('situations');
for (const lang of ['zh','ja','en','ko']) {
  situations.forEach((lines,i) => add(lang,'situation',i+1,lines.map(l=>({vi:l.vi,[lang]:l[lang]}))));
  if (lang === 'zh') continue;
  const project = c => ({id:c.id,vi:c.vi,[lang]:c[lang],jp:lang==='ja'?c.jp:undefined,kr:lang==='ko'?c.kr:undefined});
  const details = read('lessonDetails/'+lang);
  for (let i=0; i<world.length; i+=6) {
    add(lang,'stage',1+i/6,world.slice(i,i+6).map(l => ({text:l.cards[3][lang],vi:l.cards[3].vi})));
  }
  for (const [j,i] of [0,18,36,48,54,60].entries()) {
    const end = [18,36,48,54,lang==='ja'?66:60,66][j];
    add(lang,'topics',j+1,world.slice(i,end).map((_,n)=>project(dialog(i+n)[0])));
  }
  world.forEach((l,i) => {
    for (const c of [...l.cards,...extra[i]]) term(lang,c.id,i+1,[c[lang],c.vi,project(c).jp,project(c).kr],project(c));
    add(lang,'lesson',i+1,{title:l.title, cards:l.cards.map(project), tip:l.tips[lang],
      exchange:{lines:pairs[i][lang],vi:pairs[i].vi}});
    add(lang,'dialogue',i+1,dialog(i).map(project));
    add(lang,'guide',i+1,{extra:extra[i].map(project),dialog:dialog(i).map(project),detail:details[i]});
  });
}
const deck = makeDeck(read('hsk')), units = read('units'), examples = read('examples');
const notes = read('notes'), exchanges = read('zhPairs');
units.forEach((unit,i) => {
  term('zh',1500+i,i+1,[unit.t,unit.z,unit.v,unit.p],unit);
  const level = starts.findIndex(n=>n>i);
  const alternatives = units.slice(starts[level-1],starts[level]).filter(u=>u.v!==unit.v).map(u=>u.v);
  add('zh','lesson',i+1,{unit, alternatives, words:deck.slice(i*10,i*10+10), note:notes[i],
    examples:examples[i], exchange:exchanges[i]});
});
deck.forEach((w,i) => {
  const n = Math.floor(i/10);
  term('zh',i,n+1,[w.z,w.p,w.v],w);
  const row = [units[n],...examples[n],...units,...examples.flat()].find(e => e.z.includes(w.z)
    && (!['过','得','长','还','只','地'].includes(w.z) || e.p.split(/[ ，。？]/).includes(w.p)));
  add('zh','usage',i+1,row || {});
});
read('scenes').forEach((s,i)=>add('zh','scene',i+1,s));
starts.slice(1).forEach((end,i)=>add('zh','index',i+1,units.slice(starts[i],end).map(u=>({t:u.t,z:u.z}))));
const file = new URL('../api/migrations/20261219000000_study_content.sql',import.meta.url);
writeFileSync(file, [
  '-- Published lesson snapshot from apps/web/export-study.mjs',
  'CREATE TABLE study_content (lang text NOT NULL, kind text NOT NULL, num int NOT NULL,',
  '  body jsonb NOT NULL, PRIMARY KEY (lang,kind,num));',
  'INSERT INTO study_content (lang,kind,num,body) VALUES',
  rows.join(',\n')+';\n',
  'CREATE TABLE study_terms (lang text NOT NULL, id int NOT NULL, lesson int NOT NULL,',
  '  terms jsonb NOT NULL, body jsonb NOT NULL, PRIMARY KEY (lang,id));',
  'INSERT INTO study_terms (lang,id,lesson,terms,body) VALUES',
  terms.join(',\n')+';\n',
].join('\n'), {flag: 'wx'});
