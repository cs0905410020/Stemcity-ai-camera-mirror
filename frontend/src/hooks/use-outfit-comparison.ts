import {useOutfitStore} from '@/stores/outfits';
export function useOutfitComparison(){const state=useOutfitStore();return {...state,chosen:state.selected.map((id)=>state.looks.find((look)=>look.id===id)).filter((look)=>!!look)};}
