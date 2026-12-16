// Optional checks. Run from the project folder with "node tests/check.js".
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const src = name => fs.readFileSync(path.join(__dirname,"..",name+".js"),"utf8");
const lab = vm.runInNewContext(["settings","automata","graph"].map(src).join("\n")+
  "\n({SETTINGS, graphRun, builderRun, parityRun, clockRun, sizeRun, adjacencyMatrix})");
const { SETTINGS, graphRun, builderRun, parityRun, clockRun, sizeRun, adjacencyMatrix } = lab;
const builder = changes => builderRun({...SETTINGS.builder, ...changes});
assert.equal(builder({}).sum,"8");
assert.equal(builder({}).path.join(" "),"1 3 5 4 6");
assert.equal(builder({algorithm:"mst"}).sum,"9");
assert.equal(builder({algorithm:"bfs"}).path.join(" "),"1 2 3 4 5 6");
assert.equal(builder({algorithm:"dfs"}).path.join(" "),"1 2 3 5 4 6");
const named={nodes:"A B C D",edges:"A B 2\nB C 3\nC D 1\nA D 10",start:"A",end:"D",direction:"directed"};
assert.equal(builder(named).sum,"6");
assert.equal(builder({...named,start:"D",end:"A"}).success,false);
assert.equal(builder({...named,edges:"A B 0.1; B D 0.2; A D 1.2"}).sum,"0.3");
assert.equal(builder({nodes:"\u09ea",edges:"\u09e7 \u09e8 \u09e8;\u09e8 \u09ea \u09e9;\u09e7 \u09ea \u09ef",start:"\u09e7",end:"\u09ea"}).sum,"5");
assert.equal(builder({nodes:"1",edges:"",start:"1",end:"1"}).sum,"0");
assert.equal(builder({nodes:"3",edges:"1 2 0",algorithm:"mst"}).components,2);
assert.equal(adjacencyMatrix(builder({nodes:"2",edges:"1 2 0;1 2 3",start:"1",end:"2"}).graph)[0][1],"0, 3");
assert.throws(()=>builder({edges:"1 2 -1"}));
assert.throws(()=>builder({edges:"1 9 3"}));
const query = changes=>graphRun({...SETTINGS.query,...changes});
assert.equal(query({}).search.shortestCount,"2");
const changed = SETTINGS.query.edges.replace("B message T","B visit T");
assert.equal(query({edges:changed,path:"S B T"}).paths[0].accept,false);
assert.equal(query({edges:changed}).search.shortestCount,"1");
assert.equal(query({edges:changed,query:"follow (message | visit)"}).search.shortestCount,"2");
assert.equal(query({edges:"S a S;S b T",query:"a+ b"}).search.found,true);
assert.equal(query({edges:"S a S;S b T",query:"a* c"}).search.found,false);
assert.equal(query({edges:"S a S",end:"S",query:"a*"}).paths[0].edges.length,0);
assert.equal(query({edges:"S a A;S a A;A b T",query:"a b"}).search.shortestCount,"2");
assert.throws(()=>query({query:"follow ("}));
for(let i=0;i<256;i++){
  const bits=i.toString(2);
  for(const rule of ["even1","odd1","even0","odd0"]){
    const count=bits.split(rule.slice(-1)).length-1;
    assert.equal(parityRun(bits,rule).accept,(count%2===0)===rule.startsWith("even"));
  }
}
assert.equal(parityRun("").accept,true);
assert.throws(()=>parityRun("2"));
assert.equal(clockRun(2,6,5).accept,true);
assert.equal(clockRun(2,8,5).accept,false);
assert.equal(clockRun(2,7,5).accept,true);
assert.equal(clockRun(8,2,5).accept,false);
assert.equal(clockRun(0.1,0.3,0.2).accept,true);
assert.equal(clockRun(1,1,0).accept,true);
assert.equal(sizeRun(4,4,4).work,32);
assert.equal(sizeRun(10,15,3).vertices,30);
assert.throws(()=>sizeRun(0,2,3));
console.log("All PathLab checks passed.");

