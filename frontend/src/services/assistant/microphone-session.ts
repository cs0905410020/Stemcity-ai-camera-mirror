/** One microphone owner across recognition and the explicit diagnostic. */
let owner:(()=>void)|null=null;
export function cancelMicrophone(){const cancel=owner;owner=null;cancel?.();}
export function acquireMicrophone(cancel:()=>void){cancelMicrophone();owner=cancel;return ()=>{if(owner===cancel)owner=null;};}
