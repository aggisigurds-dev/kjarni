// Flytur húsið úr Þrívíddinni eins og það sést þegar gengið er inn: eitt net á hvert efni, í metrum.
// Keyrt í síðunni á þróunarþjóni (window.__sena er aðeins til þar): const hus = await page.evaluate(FLYTJA_UT);
// Vistaðu svarið sem hus.json í verkmöppunni í 3d-safn. Það eru mál heimilis: aldrei í repó.
module.exports = ()=>{const s=window.__sena,T=window.THREE,ut={},tal={};s.svid.updateMatrixWorld(true);
  const fara=(o,sest)=>{sest=sest&&o.visible;if(!sest)return;if(o.isMesh&&o.geometry?.attributes?.position&&o!==s.himinn){const m=Array.isArray(o.material)?o.material[0]:o.material,g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,c=m.color?.clone().convertLinearToSRGB().getHexString()||'ffffff';
    const k=o.userData.efni||('litur_'+c+(m.map?'_mynd':''));const P=g.attributes.position,v=new T.Vector3(),e=(ut[k]??={litur:c,gegn:m.transparent?m.opacity:1,r:m.roughness??1,p:[]});tal[k]=(tal[k]||0)+P.count/3;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);e.p.push(+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4));}}
   for(const b of o.children)fara(b,sest);};
  fara(s.svid,true);return{ut,tal,sol:s.svid.children.filter(x=>x.isDirectionalLight).map(x=>x.position.toArray()),hus:{plata:s.hus.plata,nordur:s.hus.nordur,herb:s.hus.herbergi.map(h=>({id:h.id,heiti:h.heiti,p:h.p}))},fov:s.auga.fov};};
