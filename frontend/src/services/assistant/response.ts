/** Response generation is independent of recognition and command execution. */
export function conversationalResponse(reply:string,language:'en'|'hi'|'auto',input:string){
  if(language!=='hi'&&!(language==='auto'&&/[\u0900-\u097f]/.test(input)))return reply;
  const exact:Record<string,string>={'Which color would you prefer?':'कौन सा रंग चाहेंगे?','Which clothing color would you prefer?':'कपड़ों के लिए कौन सा रंग चाहेंगे?','Which item should I adjust or remove?':'किस आइटम को बदलना या हटाना है?','Camera started.':'कैमरा शुरू हो गया है।','Camera stopped.':'कैमरा बंद हो गया है।','Captured and saved this look in the current session.':'यह लुक इस सेशन में सेव हो गया है।','Updated the selected clothing.':'चुने हुए कपड़े बदल दिए हैं।','Removed the selected item.':'चुना हुआ आइटम हटा दिया है।','Opened the captured-look comparison.':'लुक तुलना खोल दी है।'};
  return exact[reply]??reply.replace(/^Selected /,'लागू किया: ').replace(/^Restored /,'लुक वापस लागू किया: ');
}
