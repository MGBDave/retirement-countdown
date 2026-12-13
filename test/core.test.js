const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const src=html.split('/*CORE*/')[1].split('/*ENDCORE*/')[0];
const C=new Function(src+';return{addLeaveTo,addHolidays,mergeStores,seal,unseal,cleanStore,cleanPerson,mergePerson,bothOff,num,iso,dow,defaults,holidays,dayInfo,tally,builtin,parseHolidayFile,clean,easter}')();
const obs=(s,y)=>[...C.holidays(s,y,y)].map(([n])=>C.iso(n));
test('Easter and movable federal holidays',()=>{
  assert.equal(C.iso(C.easter(2027)),'2027-03-28');assert.equal(C.iso(C.easter(2028)),'2028-04-16');
  const d=C.builtin('fed',2027).map(h=>C.iso(h[0]));
  for(const x of['2027-03-26','2027-03-29','2027-05-24','2027-08-02','2027-09-06','2027-10-11'])assert.ok(d.includes(x),x);
});
test('weekend Christmas moves to Monday and Tuesday; New Year 2028 to Jan 3',()=>{
  const d=obs(C.defaults(),2027);
  for(const x of['2027-12-27','2027-12-28'])assert.ok(d.includes(x),x);
  assert.ok(obs(C.defaults(),2028).includes('2028-01-03'));
});
test('every second Friday off, and a holiday on that Friday moves',()=>{
  const s=C.defaults();s.patterns=[{anchor:'2027-01-08',every:2,label:'F'}];
  const h=C.holidays(s,2027,2027);
  assert.equal(C.dayInfo(s,h,C.num('2027-01-22')).kind,'flex');
  assert.equal(C.dayInfo(s,h,C.num('2027-01-15')).work,1);
  // anchor before and after the date both work
  assert.equal(C.dayInfo(s,h,C.num('2026-12-25')).kind,'flex');
  // 24 weeks after the anchor is off, 25 weeks is not
  assert.equal(C.dayInfo(s,h,C.num('2027-06-25')).kind,'flex');
  assert.equal(C.dayInfo(s,h,C.num('2027-07-02')).kind,'work');
});
test('tally: plain week, half day, override, leave over weekend',()=>{
  const s=C.defaults();s.preset='none';const h=C.holidays(s,2027,2027),a=C.num('2027-01-04'),b=C.num('2027-01-17');
  assert.equal(C.tally(s,h,a,b).work,10);
  s.leave=[{from:'2027-01-08',to:'2027-01-11',type:'Vacation',note:'',half:false},{from:'2027-01-12',to:'2027-01-12',type:'Vacation',note:'',half:true}];
  assert.equal(C.tally(s,h,a,b).work,7.5);
  s.overrides={'2027-01-09':'work','2027-01-13':'off'};
  assert.equal(C.tally(s,h,a,b).work,7.5);
});
test('ICS and CSV import',()=>{
  const ics='BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270215\r\nDTEND;VALUE=DATE:20270216\r\nSUMMARY:Family\r\n  Day\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270601\r\nRRULE:FREQ=YEARLY\r\nSUMMARY:Office\r\nEND:VEVENT\r\nEND:VCALENDAR';
  assert.deepEqual(C.parseHolidayFile(ics,2028).map(x=>x.date+' '+x.name),['2027-02-15 Family Day','2027-06-01 Office','2028-06-01 Office']);
  assert.deepEqual(C.parseHolidayFile('date,name\n2027-02-15,"Family Day"',2028),[{date:'2027-02-15',name:'Family Day'}]);
});
test('imported observed holiday is not doubled',()=>{
  const s=C.defaults();s.custom=[{date:'2027-12-27',name:'Christmas Day'},{date:'2027-12-28',name:'Boxing Day'}];
  const d=obs(s,2027).filter(x=>x>='2027-12-24'&&x<='2027-12-31');assert.deepEqual(d.sort(),['2027-12-27','2027-12-28']);
});
test('backup validation',()=>{
  assert.throws(()=>C.clean({}));
  const s=C.defaults();s.lastDay='2031-06-27';s.patterns=[{anchor:'2027-01-08',every:2,label:'F'}];
  assert.deepEqual(C.clean(JSON.parse(JSON.stringify(s))),s);
});
test('version 1 data upgrades; a shared schedule updates the right person',()=>{
  const v1=C.defaults();v1.lastDay='2031-06-27';
  const store=C.cleanStore(v1);assert.equal(store.people.length,1);assert.equal(store.people[0].lastDay,'2031-06-27');
  const b=C.cleanPerson({app:'retirement-countdown',id:'x1',name:'Sam'});
  assert.equal(C.mergePerson(store,b),'added');
  assert.equal(C.mergePerson(store,{...b,id:'other',name:'sam',bank:3}),'updated');
  assert.equal(store.people.length,2);assert.equal(store.people[1].bank,3);assert.equal(store.people[0].name,'Me');
});
test('shared days off with different schedules',()=>{
  const a=C.defaults(),b=C.defaults();a.preset=b.preset='none';
  a.patterns=[{anchor:'2027-01-08',every:2,label:'A'}];b.patterns=[{anchor:'2027-01-08',every:4,label:'B'}];
  const d=C.bothOff(a,new Map(),b,new Map(),C.num('2027-01-04'),C.num('2027-02-07'),9).map(x=>C.iso(x.n));
  assert.deepEqual(d,['2027-01-08','2027-02-05']);
});
test('receiving on a new device replaces the empty placeholder',()=>{
  const store=C.cleanStore(C.defaults());C.mergePerson(store,C.cleanPerson({app:'retirement-countdown',name:'Sam'}));
  assert.deepEqual(store.people.map(p=>p.name),['Sam']);
});
test('encryption round trip; wrong password fails',async()=>{
  const t=await C.seal({a:'é'},'correct horse');assert.ok(!t.includes('é'));
  assert.deepEqual(await C.unseal(t,'correct horse'),{a:'é'});
  await assert.rejects(C.unseal(t,'wrong password'));
});
test('merge: newest wins, removals stick, placeholder dropped',()=>{
  const P=(id,name,updated,bank=0)=>C.cleanPerson({app:'retirement-countdown',id,name,updated,bank});
  const S=(people,deleted={})=>({app:'retirement-countdown',version:2,active:0,people,deleted});
  let m=C.mergeStores(S([P('a','Alex',5,1),P('b','Sam',9,2)]),S([P('a','Alex',8,3),P('b','Sam',4,4)]));
  assert.deepEqual(m.people.map(p=>p.bank),[3,2]);assert.equal(m.people[m.active].name,'Alex');
  m=C.mergeStores(S([P('a','Alex',5)],{b:10}),S([P('a','Alex',5),P('b','Sam',9)]));
  assert.deepEqual(m.people.map(p=>p.name),['Alex']);
  m=C.mergeStores(S([P('z','Me',0)]),S([P('a','Alex',5)]));assert.deepEqual(m.people.map(p=>p.name),['Alex']);
});
test('add a holiday to both without duplicates',()=>{
  const a=C.defaults(),b=C.defaults(),day={date:'2027-02-15',name:'Family Day'};
  b.custom=[{...day}];
  assert.equal(C.addHolidays([a,b],[day]),1);assert.equal(a.custom.length,1);assert.equal(b.custom.length,1);
  assert.equal(C.addHolidays([a,b],[day]),0);
});
test('book time off for both without duplicates',()=>{
  const a=C.defaults(),b=C.defaults(),e={from:'2027-03-01',to:'2027-03-05',type:'Vacation',note:'',half:false};
  C.addLeaveTo([a,b],e);C.addLeaveTo([a,b],e);
  assert.equal(a.leave.length,1);assert.equal(b.leave.length,1);assert.notEqual(a.leave[0],b.leave[0]);
});
test('booking time off clears "working day" marks in that range only',()=>{
  const s=C.defaults();s.overrides={'2026-12-22':'work','2027-01-05':'work'};
  const e={from:'2026-12-22',to:'2027-01-01',type:'Vacation',note:'',half:false};
  s.leave=[{...e}];C.addLeaveTo([s],e);
  assert.deepEqual(s.overrides,{'2027-01-05':'work'});assert.equal(s.leave.length,1);
});
