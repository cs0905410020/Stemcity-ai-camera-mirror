import type {Landmark} from '@/types/tracking';
import type {OverlayAsset} from '@/types/assets';
export function faceFixture():Landmark[]{
  const face=Array.from({length:478},()=>({x:.5,y:.45,z:0,visibility:null}));
  const anchors:Record<number,[number,number]>={10:[.5,.2],152:[.5,.8],33:[.35,.4],133:[.43,.4],263:[.65,.4],362:[.57,.4],168:[.5,.39],1:[.5,.53],234:[.25,.47],454:[.75,.47],13:[.5,.63],14:[.5,.65],61:[.4,.64],291:[.6,.64],70:[.38,.34],300:[.62,.34],93:[.3,.57],323:[.7,.57],172:[.33,.7],397:[.67,.7]};
  for(const [id,[x,y]]of Object.entries(anchors))face[Number(id)]={x,y,z:0,visibility:null};return face;
}
export function overlayFixture(target:OverlayAsset['anchor_config']['target']='hair'):OverlayAsset {
  const slot=target==='ears'?'earrings':target==='head'?'headwear':target==='neck'?'necklace':target;
  return {id:1,kind:target==='hair'?'hairstyles':target==='eyewear'?'eyewear':target==='beard'||target==='moustache'?'grooming':'accessories',name:`Test ${target}`,category:'Sample',subcategory:'Sample',asset_path:'/assets/face/test.svg',thumbnail_path:'/assets/face/test.svg',foreground_path:'/assets/face/test.svg',background_path:'',color_mask_path:'',colors:['#30231d'],active:true,sort_order:0,anchor_config:{target,origin:{x:0,y:0},extent:{x:1,y:1},minimum_confidence:.6},transform_config:{width:1,height:1,offset:{x:0,y:0},rotation:0,perspective:target==='eyewear'},rendering_config:{slot,order:target==='hair'?75:50,background_order:5,occlusion:'none',lens_path:'',max_yaw:55,max_pitch:45},variants:[]};
}
