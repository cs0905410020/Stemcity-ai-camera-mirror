import time
import uuid
from collections import OrderedDict


class ConversationContextService:
    def __init__(self):self.sessions=OrderedDict()
    def history(self,key):
        value=self.sessions.get(key)
        return list(value['messages']) if value and time.monotonic()-value['updated']<=1800 else []
    def append(self,session_id,message,reply):
        now=time.monotonic()
        for key,value in list(self.sessions.items()):
            if now-value['updated']>1800:self.sessions.pop(key,None)
        key=session_id or str(uuid.uuid4());old=self.sessions.pop(key,{'messages':[]})
        history=(old['messages']+[{'role':'user','content':message},{'role':'assistant','content':reply}])[-24:]
        self.sessions[key]={'messages':history,'updated':now}
        while len(self.sessions)>100:self.sessions.popitem(last=False)
        return key,history
    def clear(self,key):self.sessions.pop(key,None)


conversations=ConversationContextService()
