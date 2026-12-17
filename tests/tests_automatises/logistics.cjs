const assert=require('node:assert/strict');
const test=require('node:test');
require('../../assets/js/logistics.js');
const L=globalThis.Nexa.logistics;
const Engine=L.LogisticsSimulationEngine;
const C=L.config;
test('Projection et dégagement des deux extrémités',()=>{
  for(let s=C.entry;s<=C.exit;s++) assert.ok(Math.abs(L.station(L.project(s))-s)<1e-9);
  for(const spec of [C.van,C.truck]) {
    assert.ok(L.project(C.entry)>C.edge);
    assert.ok(L.pose({...spec,position:C.exit,previous:C.exit}).end<0);
  }
  for(const [x,end,y] of C.fixed) assert.ok(L.road(x)>y && L.road(end)>y);
});
test('Trafic, freinage, roues et quai pendant dix minutes',()=>{
  const engine=new Engine();
  let gap=Infinity, braking=0;
  const states=new Set(),dockStates=new Set();
  for(let i=0;i<36000;i++){
    const old=new Map(engine.traffic.vehicles.map(v=>[v.id,v.velocity]));
    engine.step();
    const {traffic,docks,lift}=engine;
    let ahead;
    for(const v of traffic.vehicles) {
      const delta=v.position-v.previous;
      const decel=((old.get(v.id)??v.velocity)-v.velocity)/C.dt;
      braking=Math.max(braking,decel);
      assert.ok(decel<=v.brakingForce+.0001,JSON.stringify(v));
      assert.ok(delta>=0 && delta<.1);
      assert.ok(Math.abs((v.position-C.entry)+v.wheelRotation*v.radius)<1e-8);
      if(ahead){
        gap=Math.min(gap,v.followingDistance);
        assert.ok(v.followingDistance>=C.stop-.001);
        assert.ok(L.pose(ahead).end<L.pose(v).nose);
      }
      ahead=v;
    }
    const d=docks.transfer;
    dockStates.add(d.state);
    const owners=traffic.vehicles.filter(v=>v.assignedDock!==null);
    assert.equal(owners.length,d.owner===null?0:1);
    if (owners.length) assert.equal(owners[0].id,d.owner);
    if(['LOADING','UNLOADING'].includes(d.state)) assert.equal(owners[0].velocity,0);
    states.add(lift.state);
    assert.ok(lift.position>=0 && lift.position<=C.lift.drop);
    const x=L.apron(lift.position);
    assert.ok(x+1388*L.liftScale(x)<C.fixed.at(-1)[0]);
    assert.ok(L.liftFloor(x)<L.road(x)-45);
  }
  assert.ok(engine.lift.cycles>=6);
  assert.ok(dockStates.has('LOADING') && dockStates.has('UNLOADING'));
  assert.equal(states.size,6);
  console.log({gap,braking,vehicles:engine.traffic.serial,cycles:engine.lift.cycles});
});
test('Même évolution à 24, 30, 60 et 144 Hz',()=>{
  function result(fps){
    const e=new Engine('truck');
    for(let i=0;i<100*fps;i++) e.advance(1/fps);
    return [e.clock,e.traffic.vehicles,e.lift,e.docks];
  }
  const baseline=result(60);
  for(const fps of [24,30,144]) assert.deepEqual(result(fps),baseline);
});
